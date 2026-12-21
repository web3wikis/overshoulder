<div align="center">

<img src="icon.svg" width="88" alt="Overshoulder icon">

# Overshoulder

### The open-source Skydive for screens you can't install anything on.

OpenAI Skydive and every open-source clone this month run on the computer they control. Overshoulder runs on the phone in your hand.<br>
Point it at a TV menu, a router page, a BIOS, an ATM or a locked work laptop, say what you want, and it draws an arrow on the exact button and says the step out loud.<br>
**Plus an MCP server and CLI, so Claude Code, Cursor or Codex can finally see a screen they can't touch.** Free with Gemini, or Claude, GPT, Groq or a local model.

[**Try it on your phone →**](https://web3wikis.github.io/overshoulder/) &nbsp;·&nbsp; [Give your agent eyes](#give-your-agent-eyes-mcp-cli-skill) &nbsp;·&nbsp; [How it works](#how-it-works) &nbsp;·&nbsp; [Use any AI](#use-any-ai)

[![MIT license](https://img.shields.io/badge/license-MIT-ffd400?style=flat-square)](LICENSE)
![No install](https://img.shields.io/badge/install-none-2bd576?style=flat-square)
![Free to start](https://img.shields.io/badge/cost-free%20with%20Gemini-2bd576?style=flat-square)
![Any model](https://img.shields.io/badge/models-Gemini%20·%20Claude%20·%20GPT%20·%20Groq%20·%20local-8a93a3?style=flat-square)
![Voice](https://img.shields.io/badge/voice-Kokoro%20on%20device-8a93a3?style=flat-square)
![MCP server](https://img.shields.io/badge/MCP-where__to__tap-7c5cff?style=flat-square)
![No build step](https://img.shields.io/badge/build-none-8a93a3?style=flat-square)

<img src="docs/img/demo.gif" width="300" alt="Overshoulder walking through turning on a router's guest Wi-Fi: an arrow points at Guest Network, then the switch, then Save, then a green tick">

<a href="https://x.com/web3wikis/status/2133300498895953930"><img src="https://img.shields.io/badge/%E2%96%B6%20Watch%20the%20demo%20video-on%20X-111111?style=for-the-badge&logo=x&logoColor=white" alt="Watch the demo video on X"></a>

</div>

<!-- DEMO VIDEO: drag the video onto the empty line below this one -->

```bash
# Give Claude Code eyes on any physical screen (free Gemini key from aistudio.google.com/apikey)
claude mcp add overshoulder -e GEMINI_API_KEY=your-key -- npx -y github:web3wikis/overshoulder mcp

# Or straight from the terminal
npx -y github:web3wikis/overshoulder tv.jpg "turn on subtitles"
# example output:
# → Highlight "Subtitles" and press OK to switch it on.
#   at x=412, y=377 (box 318, 352, 506, 402)
#   arrow drawn on overshoulder-step.svg
```


---

Desktop agents like OpenAI's Skydive, [Freefall](https://github.com/walidboulanouar/freefall), [OpenSky](https://github.com/saadkamal/opensky), [DeskDive](https://github.com/lymvista/DeskDive) and [Clicky](https://github.com/farzaa/clicky) are great when you can install software on the computer in front of you. Most of the screens that confuse people aren't like that:

- the **smart TV** where the subtitles setting hides three menus deep
- the **router page** at 192.168.0.1 that nobody has opened since it was set up
- the **work laptop** you're not allowed to install anything on
- the **ATM, ticket machine or self-checkout** in a language you don't read
- **Mum's PC**, where she calls you because a pop-up appeared
- the **BIOS, boot menu or headless box** your coding agent is trying to help you set up

Overshoulder lives on the phone that's already in your hand. You point it at the screen, say what you want, and it freezes the frame and draws a big arrow on the exact thing to press, then reads the step out loud. Do it, tap **I did it**, and it looks again.

<p align="center"><img src="docs/img/steps.png" width="820" alt="Four phone screens: an arrow on Guest Network, an arrow on the Enable switch, an arrow on Save, then a green tick on Settings saved"></p>

## Try it

**On your phone:** open **[web3wikis.github.io/overshoulder](https://web3wikis.github.io/overshoulder/)**, tap **See a demo first** to watch it work with no key, then get a [free key](#get-a-free-key) to use it for real. Add it to your home screen and it opens like an app. Opened it on a computer? The page shows a code to scan with your phone.

**Host your own copy** (any static host with HTTPS: GitHub Pages, Netlify, Cloudflare Pages):

```bash
git clone https://github.com/web3wikis/overshoulder
cd overshoulder
npx serve .        # or any static server; phones need HTTPS for the camera
```

**Share it with family without giving them a key:** run the tiny proxy (below) and point their app at it.

## Give your agent eyes (MCP, CLI, skill)

Coding agents can drive a terminal and a browser, then get stuck the moment the fix is on a screen they can't reach: the router admin page, the BIOS, the TV on the Raspberry Pi, the printer panel, a kiosk. Overshoulder gives them one tool for that. The person sends a photo, the agent gets back the next action and the exact box to press.

**MCP server** (Claude Code, Cursor, Codex, Windsurf, any MCP client):

```bash
claude mcp add overshoulder -e GEMINI_API_KEY=your-key -- npx -y github:web3wikis/overshoulder mcp
```

```json
{ "mcpServers": { "overshoulder": { "command": "npx", "args": ["-y", "github:web3wikis/overshoulder", "mcp"], "env": { "GEMINI_API_KEY": "your-key" } } } }
```

One tool, `where_to_tap({ image, goal, history? })`, returns:

```json
{
  "status": "step",
  "instruction": "Highlight \"Subtitles\" and press OK to switch it on.",
  "action": "press",
  "label": "Subtitles",
  "box": [318, 352, 506, 402],
  "center": [412, 377],
  "overlay_file": "/tmp/overshoulder-1766340000000.svg"
}
```

**CLI:** `npx -y github:web3wikis/overshoulder <photo> "<goal>" [--json] [--out step.svg] [--provider gemini|anthropic|openai|groq|openrouter|custom]`. It writes an SVG of the photo with the arrow and spotlight drawn on, so you can send it straight back to the person.

**Claude skill:** copy [`skills/overshoulder`](skills/overshoulder/SKILL.md) into `~/.claude/skills/` and Claude Code will reach for it whenever someone is stuck on a screen it can't control.

**In your own code** (Node 20+, no dependencies):

```js
import { locate } from 'overshoulder/cli/core.mjs';
const step = await locate({ image: 'router.jpg', goal: 'enable guest wifi' });
// step.instruction, step.box (pixels of your photo), step.center, step.overlay (SVG)
```

Keys are read from `GEMINI_API_KEY`, `ANTHROPIC_API_KEY`, `OPENAI_API_KEY`, `GROQ_API_KEY`, `OPENROUTER_API_KEY`, or `CUSTOM_BASE_URL` for Ollama and LM Studio. Claude answers in pixels of the image it sees and gets scaled back; every other model answers in 0 to 1000 boxes. Either way the box lands on your photo.

## How it works

```
 you point the phone ─► tap "What do I tap?" ─► one photo + your goal + the steps so far
                                                         │
                                                         ▼
                                    the AI you picked answers with JSON:
                                    { "instruction": "Click Save", "box": [x1,y1,x2,y2] }
                                                         │
 you press it, tap "I did it" ◄── arrow + spotlight drawn on the frozen photo, read aloud
        │
        └─► it counts down 3·2·1 and looks again, until the AI says "done"
```

- **One step at a time.** No live video, no screen recording. Each step is a single photo, so it's cheap, quick and private.
- **Pixel-exact arrows.** The photo is resized to exactly what the model sees before sending, and the model is told that size, so its box lands on the right button without any guesswork ([`src/image.js`](src/image.js), [`src/overlay.js`](src/overlay.js)).
- **Remote controls and real buttons count.** On a TV it says "press the arrow keys, then OK". On an ATM it points at the physical key.
- **When it can't see,** it says so ("move closer, the screen has glare") instead of guessing.

## Features

| | |
|---|---|
| 📱 **Any phone, no app store** | One HTML page. Installable as an app (PWA). Works offline for everything except the AI call. |
| 🎯 **Arrow and spotlight** | The screen dims except the one thing to press, with a pulsing outline and an arrow that keeps clear of the button. |
| 🗣️ **Talk or type** | Say your goal with the mic, hear every step read out in a natural Kokoro voice that runs on the phone. Answers come back in the language you asked in. |
| 🔁 **Remembers the steps** | Every photo carries the steps so far, so "I did it" and "Didn't work" both move things forward. |
| 🛡️ **Safety built in** | Never asks for passwords or PINs, reminds you to cover the keypad at an ATM, and stops with a warning when a screen looks like a scam. |
| 🤖 **Agent-ready** | An MCP server, a CLI and a Claude skill, so any coding agent can guide a person through a screen it can't touch. |
| 🔌 **Free or any model** | Free with Gemini, Groq or OpenRouter's free models. Or Claude, OpenAI, OpenRouter, or anything OpenAI-compatible such as Ollama and LM Studio. |
| 🧪 **No-key demo** | Two built-in walkthroughs (router guest Wi-Fi, TV subtitles) so anyone can see it before setting anything up. |
| 🪶 **Zero dependencies** | No framework, no build. About 1,500 lines you can read in one sitting. |

## Use any AI

Open settings (⚙️), pick an AI and paste a key. The key stays in your browser on your phone and is sent only to that AI.

| AI | Cost | Where to get a key | Default model | Notes |
|---|---|---|---|---|
| **Gemini** (suggested first) | Free plan | aistudio.google.com/apikey | `gemini-3.6-flash` | No card. Uses Gemini's native 0 to 1000 box format. |
| **Groq** | Free plan | console.groq.com/keys | `qwen/qwen3.8-27b` | Very fast. Daily limit on free use. |
| **OpenRouter free** | Free | openrouter.ai/keys | `openrouter/free` | Picks a free model that can read images. Daily limit, accuracy varies. |
| **Claude** | Paid | console.anthropic.com | `claude-opus-5-5` | Most accurate. `claude-haiku-5-5` is the cheap, fast choice. |
| **OpenAI** | Paid | platform.openai.com | `gpt-6.1-terra` | Type any vision model name in the Model box. |
| **OpenRouter** | Paid | openrouter.ai/keys | `anthropic/claude-opus-5-5` | One key, hundreds of models. |
| **Local / self-hosted** | Free | none | `qwen2.5vl` | Any OpenAI-compatible server: Ollama, LM Studio, vLLM. Fully offline. |
| **My own server** | Your choice | your proxy | set on the server | No key on the phone at all. See below. |

### Get a free key

Each takes about a minute. The app walks you through the same steps.

**Gemini (Google)**
1. Open [aistudio.google.com/apikey](https://aistudio.google.com/apikey) and sign in with any Google account. No card needed.
2. Tap **Create API key**, then copy it.
3. In Overshoulder, open settings, pick **Gemini** and paste it.

**Groq**
1. Open [console.groq.com/keys](https://console.groq.com/keys) and sign up free.
2. Tap **Create API Key**, give it any name and copy it. It is shown only once.
3. In Overshoulder, pick **Groq** and paste it.

**OpenRouter free models**
1. Open [openrouter.ai/keys](https://openrouter.ai/keys) and sign up free.
2. Tap **Create API Key**, give it any name and copy it. It is shown only once.
3. In Overshoulder, pick **OpenRouter free** and paste it.

Free plans have daily limits, and on some of them the provider may use what you send to improve its AI. Don't point a free plan at passwords or bank details.

**Why there's no shared test key:** a key inside a public web page can be copied by anyone and used up within hours. To let people try it with no key, run the proxy below with your own free key and a daily cap.

Adding another provider is one entry in [`src/providers.js`](src/providers.js).

Every spoken step uses [Kokoro](https://github.com/hexgrad/kokoro) (Apache-2.0), an open voice model. The demo's narration is recorded with it by [`tools/make-voice.py`](tools/make-voice.py), and live steps run it on your phone through [kokoro-js](https://www.npmjs.com/package/kokoro-js) (vendored in `vendor/`). The model downloads once (about 90 MB) the first time you start, and your phone's own voice covers the first step while it does. Settings > Phone's own voice skips the download.

### Run the proxy (no key on the phone)

```bash
ANTHROPIC_API_KEY=sk-ant-... node proxy/server.mjs      # serves the app and /api/step on :8787
# optional: OVERSHOULDER_TOKEN=family-secret  OVERSHOULDER_PROVIDER=gemini  GEMINI_API_KEY=...
```

Or deploy the same thing as a Cloudflare Worker: [`proxy/worker.js`](proxy/worker.js). The server writes the prompt itself and only answers "what's the next step on this screen", so a shared proxy can't be used as a free general-purpose AI. It has a per-person rate limit and an optional shared secret.

## Privacy

- Photos go straight from your phone to the AI you chose (or your own proxy). There is no Overshoulder server, no account and no analytics.
- Nothing is saved: not the photos, not your goal, not the steps. Your key and settings are kept in your browser's local storage on that phone only. **Remove my key** in settings deletes it.
- Each provider's own data policy applies to what you send it. If that matters for a screen, use a local model.

## Safety

Overshoulder is built for people who are already a bit lost, so it's careful on their behalf:

- It **never asks you to type a password, PIN or card number**, and never reads one out.
- At ATMs and card machines it reminds you to **cover the keypad**.
- If a screen looks like a **scam** (fake virus warnings, "call this number", gift card requests, remote-access prompts), it stops and says so instead of helping you click through.
- It points and explains. **It never presses anything itself**, so you stay in control of every step.

## How it compares

| | Overshoulder | Skydive and the desktop clones (Freefall, OpenSky, DeskDive, Clicky) |
|---|---|---|
| Runs on | Your phone, in the browser | The computer it controls |
| Works on TVs, routers, BIOS, ATMs, kiosks, locked work laptops | ✅ | ❌ needs an install on that machine |
| Install | None | Download and grant screen and input permissions |
| Clicks for you | ❌ by design, you press | ✅ |
| Usable by another agent | ✅ MCP server and CLI | It is the agent |
| Models | Gemini (free), Claude, GPT, Groq, OpenRouter, local | Varies |

Different tools for different moments. If you can install on the machine and want it to click for you, use a desktop agent. If you can't, or the "screen" is a TV, use this. They also work together: a desktop agent can call `where_to_tap` for the screens next to it.

## FAQ

**Does it watch my screen continuously?** No. It sends one photo when you tap, plus a few words about the steps so far.

**How much does it cost?** The app is free. Each step is one AI request with one image, which costs from a fraction of a cent to about two cents depending on the model. A local model costs nothing.

**Why doesn't it just open a live video call with the AI?** Single photos are cheaper, work on slow connections, and give you a still image with the arrow on it to look at while you find the button.

**The arrow is a bit off.** Hold the phone square-on to the screen, fill the frame, and avoid glare. If it's still off, try a larger model in settings.

**Can my mum use it without me setting up a key?** Yes: run the proxy once, then open settings on her phone, pick **My own server** and enter its address.

**Does it work on iPhone?** Yes, in Safari, as long as the page is on HTTPS. If the camera is blocked it falls back to taking a photo with the camera app.

## Roadmap

- [ ] **Record once, guide forever:** walk through a task once and share a link that guides someone else through the same steps on their own screen.
- [ ] **Hands-free mode:** say "next" instead of tapping, for when both hands are busy with a remote or a cable.
- [ ] Live mode on fast connections, re-pointing as you move.
- [ ] Share target, so you can send a screenshot from any app.
- [ ] Phone pairing for agents: the agent sends a link, the person points their phone, the agent gets the photo without anyone saving a file.
- [ ] Publish to npm, so it's `npx overshoulder`.
- [ ] Translated interface.

Ideas and votes welcome in [Issues](../../issues).

## Contributing

Pull requests are welcome. The app is plain HTML, CSS and ES modules with no build step:

```bash
npm install        # dev tools only: jsdom and resvg for tests and images
npm test           # unit tests, arrow-placement checks on the sample photos, and a UI run-through
npm start          # local server with the proxy on http://localhost:8787
```

The sample photos and the README images are generated: `npm run assets` rebuilds them. See [CONTRIBUTING.md](CONTRIBUTING.md).

## License

[MIT](LICENSE). Use it, fork it, ship it to your family.

If it saved you a phone call, or a trip to your parents' house, a ⭐ helps the next person find it.
