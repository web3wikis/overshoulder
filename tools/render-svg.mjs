// Render SVG files to PNG with resvg (dev tool; `npm install` first).
// Usage: node tools/render-svg.mjs <dir>              renders every .svg in dir
//        node tools/render-svg.mjs in.svg out.png ...  renders pairs
import { readFileSync, writeFileSync, readdirSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';

const require = createRequire(join(process.env.DEV_DEPS || process.env.RESVG_FROM || process.cwd(), 'noop.js'));
const { Resvg } = require('@resvg/resvg-js');

const render = (input, output) => {
  const r = new Resvg(readFileSync(input, 'utf8'), { font: { loadSystemFonts: true, defaultFontFamily: 'Inter' } });
  writeFileSync(output, r.render().asPng());
};

const args = process.argv.slice(2);
if (args.length === 1 && statSync(args[0]).isDirectory()) {
  for (const f of readdirSync(args[0]).filter((n) => n.endsWith('.svg'))) render(join(args[0], f), join(args[0], f.replace(/\.svg$/, '.png')));
} else {
  for (let i = 0; i < args.length; i += 2) render(args[i], args[i + 1]);
}
