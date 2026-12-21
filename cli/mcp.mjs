// A tiny MCP server over stdio, with no dependencies. It gives any agent one
// tool: where_to_tap. The agent passes a photo of a screen it cannot touch (a
// TV, a router page, a BIOS, a kiosk, a phone, someone else's laptop) and a
// goal; it gets back the next action and the box to press.
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { locate } from './core.mjs';

export const TOOLS = [{
  name: 'where_to_tap',
  title: 'Where to tap',
  description: 'Look at a photo or screenshot of any screen (TV, router admin page, BIOS, ATM, kiosk, car display, a phone, another computer) and return the single next action toward a goal, with the bounding box of the exact button, field or remote key to press, in pixels of the photo. Also writes an SVG of the photo with an arrow on that spot. Call it again with the new photo and the steps so far until status is "done".',
  inputSchema: {
    type: 'object',
    properties: {
      image: { type: 'string', description: 'Path, http(s) URL or data: URL of a JPEG, PNG or WebP photo of the screen.' },
      goal: { type: 'string', description: 'What the person wants to do, in their words, e.g. "turn on subtitles".' },
      history: {
        type: 'array',
        description: 'Steps already taken, oldest first, so the next answer follows on.',
        items: { type: 'object', properties: { instruction: { type: 'string' }, result: { type: 'string', description: 'done, failed, skipped' } }, required: ['instruction'] },
      },
      note: { type: 'string', description: 'Optional note, e.g. "the last step did not work".' },
    },
    required: ['image', 'goal'],
  },
}];

export async function handle(msg, { locateFn = locate } = {}) {
  const { id, method, params = {} } = msg;
  const ok = (result) => ({ jsonrpc: '2.0', id, result });
  switch (method) {
    case 'initialize':
      return ok({
        protocolVersion: params.protocolVersion || '2025-06-18',
        capabilities: { tools: {} },
        serverInfo: { name: 'overshoulder', version: '0.2.0' },
        instructions: 'Use where_to_tap when someone is stuck on a screen you cannot control directly. Ask them for a photo of it.',
      });
    case 'ping':
      return ok({});
    case 'tools/list':
      return ok({ tools: TOOLS });
    case 'tools/call': {
      if (params.name !== 'where_to_tap') return { jsonrpc: '2.0', id, error: { code: -32602, message: `Unknown tool ${params.name}` } };
      try {
        const step = await locateFn(params.arguments || {});
        const { overlay, ...rest } = step;
        const file = join(tmpdir(), `overshoulder-${Date.now()}.svg`);
        await writeFile(file, overlay);
        const result = { ...rest, overlay_file: file };
        return ok({ content: [{ type: 'text', text: JSON.stringify(result, null, 2) }], structuredContent: result, isError: false });
      } catch (e) {
        return ok({ content: [{ type: 'text', text: e.message }], isError: true });
      }
    }
    default:
      if (id === undefined) return null; // a notification needs no answer
      return { jsonrpc: '2.0', id, error: { code: -32601, message: `Method not found: ${method}` } };
  }
}

export function serve({ input = process.stdin, output = process.stdout } = {}) {
  let buf = '';
  input.setEncoding('utf8');
  input.on('data', (chunk) => {
    buf += chunk;
    let nl;
    while ((nl = buf.indexOf('\n')) >= 0) {
      const line = buf.slice(0, nl).trim();
      buf = buf.slice(nl + 1);
      if (!line) continue;
      let msg;
      try { msg = JSON.parse(line); } catch {
        output.write(JSON.stringify({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error' } }) + '\n');
        continue;
      }
      handle(msg).then((res) => { if (res) output.write(JSON.stringify(res) + '\n'); });
    }
  });
}
