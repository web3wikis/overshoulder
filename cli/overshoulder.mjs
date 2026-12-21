#!/usr/bin/env node
// overshoulder <photo> "<goal>"   ->  the next step, and an SVG with the arrow drawn on.
// overshoulder mcp                ->  run as an MCP server (Claude Code, Cursor, Codex, any MCP client).
import { writeFile } from 'node:fs/promises';
import { locate } from './core.mjs';

const HELP = `Overshoulder: point at any screen, get where to tap.

Usage
  overshoulder <photo> "<goal>" [--out arrow.svg] [--json] [--provider gemini] [--model name]
  overshoulder mcp

  <photo>  a phone photo or screenshot of any screen (JPEG, PNG, WebP), a path or URL
  <goal>   what you want to do, in any language

Keys (first one found is used)
  GEMINI_API_KEY      free at https://aistudio.google.com/apikey
  ANTHROPIC_API_KEY   OPENAI_API_KEY   GROQ_API_KEY   OPENROUTER_API_KEY
  CUSTOM_BASE_URL     an OpenAI-compatible server, e.g. http://localhost:11434/v1 (Ollama)

Examples
  overshoulder tv.jpg "turn on subtitles"
  overshoulder router.png "enable guest wifi" --out step.svg
  overshoulder bios.jpg "boot from the USB stick" --json
`;

function parseArgs(argv) {
  const opts = { pos: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--json') opts.json = true;
    else if (a === '-h' || a === '--help') opts.help = true;
    else if (a === '--out' || a === '-o') opts.out = argv[++i];
    else if (a === '--provider' || a === '-p') opts.provider = argv[++i];
    else if (a === '--model' || a === '-m') opts.model = argv[++i];
    else opts.pos.push(a);
  }
  return opts;
}

async function main() {
  const argv = process.argv.slice(2);
  if (argv[0] === 'mcp') {
    const { serve } = await import('./mcp.mjs');
    return serve();
  }
  const o = parseArgs(argv);
  if (o.help || o.pos.length < 2) {
    process.stdout.write(HELP);
    process.exitCode = o.help ? 0 : 1;
    return;
  }
  const [image, ...goalParts] = o.pos;
  const step = await locate({ image, goal: goalParts.join(' '), provider: o.provider, model: o.model });
  const out = o.out || 'overshoulder-step.svg';
  await writeFile(out, step.overlay);
  if (o.json) {
    const { overlay, ...rest } = step;
    process.stdout.write(JSON.stringify({ ...rest, overlay_file: out }, null, 2) + '\n');
    return;
  }
  const where = step.center ? `  at x=${step.center[0]}, y=${step.center[1]} (box ${step.box.join(', ')})` : '';
  process.stdout.write(`${step.status === 'done' ? 'Done: ' : '→ '}${step.instruction}\n${where ? where + '\n' : ''}${step.caution ? '  ! ' + step.caution + '\n' : ''}  arrow drawn on ${out}  (${step.provider} · ${step.model})\n`);
}

main().catch((e) => {
  process.stderr.write(`overshoulder: ${e.message}\n`);
  process.exitCode = 1;
});
