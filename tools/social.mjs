// 1280x640 social preview and the README banner, from the demo mockups.
// Usage: DEV_DEPS=... node tools/social.mjs <mockup dir> <out dir>
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
const require = createRequire(join(process.env.DEV_DEPS || process.cwd(), 'noop.js'));
const { Resvg } = require('@resvg/resvg-js');
const [mock, out] = process.argv.slice(2);
const png = (n) => 'data:image/png;base64,' + readFileSync(join(mock, n)).toString('base64');
const iconPng = 'data:image/png;base64,' + readFileSync(new URL('../docs/img/icon-512.png', import.meta.url)).toString('base64');
const PW = 414, PH = 868; // framed phone size

function phoneAt(name, x, y, h, rot = 0) {
  const w = h * PW / PH;
  return `<g transform="rotate(${rot} ${x + w / 2} ${y + h / 2})"><rect x="${x + 10}" y="${y + 20}" width="${w}" height="${h}" rx="${h * 0.067}" fill="#000" opacity="0.5" filter="url(#blur)"/><image href="${png(name)}" x="${x}" y="${y}" width="${w}" height="${h}"/></g>`;
}

const social = `<svg xmlns="http://www.w3.org/2000/svg" width="1280" height="640" viewBox="0 0 1280 640">
<defs><radialGradient id="bg" cx="0.75" cy="0.3" r="0.9"><stop offset="0" stop-color="#2d2710"/><stop offset="0.6" stop-color="#0d0f12"/></radialGradient>
<filter id="blur"><feGaussianBlur stdDeviation="14"/></filter>
<style>text{font-family:Inter,sans-serif}</style></defs>
<rect width="1280" height="640" fill="url(#bg)"/>
<image href="${iconPng}" x="72" y="96" width="76" height="76"/>
<text x="166" y="152" font-size="56" font-weight="800" fill="#fff" letter-spacing="-1.5">Overshoulder</text>
<text x="72" y="262" font-size="46" font-weight="700" fill="#fff" letter-spacing="-1">Point your phone</text>
<text x="72" y="318" font-size="46" font-weight="700" fill="#fff" letter-spacing="-1">at any screen.</text>
<text x="72" y="374" font-size="46" font-weight="700" fill="#ffd400" letter-spacing="-1">It shows you where to tap.</text>
<text x="72" y="458" font-size="24" fill="#c5cad3">TVs, routers, ATMs, your parents' PC.</text>
<text x="72" y="494" font-size="24" fill="#c5cad3">A web page, no install. Any AI model.</text>
<text x="72" y="566" font-size="20" fill="#7d8591">Open source · MIT</text>
${phoneAt('tv-3.png', 880, 120, 560, 6)}
${phoneAt('router-1.png', 720, 60, 590, -4)}
</svg>`;
writeFileSync(join(out, 'social-preview.png'), new Resvg(social, { font: { loadSystemFonts: true, defaultFontFamily: 'Inter' } }).render().asPng());

// Banner: four steps of the router demo side by side.
const names = ['router-1.png', 'router-2.png', 'router-3.png', 'router-4.png'];
const h = 560, w = h * PW / PH, gap = 28, W = names.length * w + (names.length + 1) * gap;
const banner = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${h + 80}" viewBox="0 0 ${W} ${h + 80}">
<defs><style>text{font-family:Inter,sans-serif}</style></defs>
${names.map((n, i) => `<image href="${png(n)}" x="${gap + i * (w + gap)}" y="10" width="${w}" height="${h}"/><text x="${gap + i * (w + gap) + w / 2}" y="${h + 56}" text-anchor="middle" font-size="24" font-weight="700" fill="#8b929c">${i < 3 ? 'Step ' + (i + 1) : 'Done'}</text>`).join('')}
</svg>`;
writeFileSync(join(out, 'steps.png'), new Resvg(banner, { fitTo: { mode: 'width', value: 1400 }, font: { loadSystemFonts: true, defaultFontFamily: 'Inter' } }).render().asPng());
console.log('ok');
