// Renders each demo step with its overlay to PNG, to check that arrows land
// on the right element. Usage: RESVG_FROM=/path/with/node_modules node tools/composite.mjs outDir [width]
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { DEMO_SCENES } from '../demo/scenes.js';
import { overlaySVG } from '../src/overlay.js';

const require = createRequire(join(process.env.DEV_DEPS || process.env.RESVG_FROM || process.cwd(), 'x.js'));
const { Resvg } = require('@resvg/resvg-js');
const out = process.argv[2] || 'composites';
const width = Number(process.argv[3] || 480);
mkdirSync(out, { recursive: true });

export function composite(scene, step) {
  const { width: W, height: H } = scene;
  const b64 = readFileSync(new URL(`../demo/${step.image}`, import.meta.url)).toString('base64');
  const ov = overlaySVG(W, H, step.answer).replace(/^<svg[^>]*>/, '').replace(/<\/svg>$/, '');
  return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}"><image href="data:image/jpeg;base64,${b64}" width="${W}" height="${H}"/>${ov}</svg>`;
}

for (const scene of DEMO_SCENES) {
  for (const step of scene.steps) {
    const svg = composite(scene, step);
    const png = new Resvg(svg, { fitTo: { mode: 'width', value: width } }).render().asPng();
    const name = step.image.replace('.jpg', '.png');
    writeFileSync(join(out, name), png);
    console.log(name, step.answer.box.join(','));
  }
}
